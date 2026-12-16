using AutoMapper;
using TravelAgency.Application.Features.ExtraServices;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class ExtraServiceProfile : Profile
{
    public ExtraServiceProfile()
    {
        CreateMap<CreateExtraServiceDto, ExtraService>(MemberList.Source);
        CreateMap<UpdateExtraServiceDto, ExtraService>(MemberList.Source);
        CreateMap<ExtraService, ExtraServiceDto>();
        CreateMap<ExtraService, ExtraServiceListItemDto>();
    }
}
