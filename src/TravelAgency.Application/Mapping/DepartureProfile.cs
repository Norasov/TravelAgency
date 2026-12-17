using AutoMapper;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class DepartureProfile : Profile
{
    public DepartureProfile()
    {
        CreateMap<CreateDepartureDto, TourDeparture>(MemberList.Source);
        CreateMap<TourDeparture, DepartureDto>()
            .ForMember(d => d.TourTitle, o => o.MapFrom(s => s.Tour!.Title))
            .ForMember(d => d.FreeSeats, o => o.MapFrom(s => s.TotalSeats - s.ReservedSeats))
            .ForMember(d => d.ApproxPrices, o => o.Ignore())
            .ForMember(d => d.PriceFrom, o => o.Ignore()); // считается сервисом: Money.Round(BasePrice × курс × k_season)
        CreateMap<TourDeparture, DepartureListItemDto>()
            .ForMember(d => d.FreeSeats, o => o.MapFrom(s => s.TotalSeats - s.ReservedSeats))
            .ForMember(d => d.ApproxPrices, o => o.Ignore())
            .ForMember(d => d.PriceFrom, o => o.Ignore()); // считается сервисом: Money.Round(BasePrice × курс × k_season)
    }
}
